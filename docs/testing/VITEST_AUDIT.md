# Audit Strategi Vitest - Kontrakan Abima

Tanggal audit: 2026-12-03

Dokumen ini merupakan hasil Step 1 dari implementasi QA strategy. Audit dilakukan tanpa mengubah business logic, schema database, atau konfigurasi Supabase production.

## 1. Gambaran arsitektur

Kontrakan Abima menggunakan Next.js App Router, React 19, TypeScript strict, Supabase SSR/Browser, Zod, Ant Design, Tailwind CSS, dan Day.js. Struktur domain utama berada di `src/features`, sedangkan akses data dan server action berada di `src/services`.

Alur pengujian yang disarankan:

- Unit test: helper murni, formatter, validasi Zod, data mapping, dan aturan perhitungan.
- Integration test: service, server action, RPC Supabase, pagination, authentication, dan agregasi lintas service.
- Component test: komponen React yang memiliki conditional rendering atau interaksi pengguna.
- E2E Playwright: alur pengguna lintas halaman dan browser.

Vitest belum tersedia di repository. Playwright sudah dikonfigurasi di `playwright.config.ts` dan test login berada di `tests/auth/login.spec.ts`. Playwright harus dipertahankan dan tidak diduplikasi ke Vitest.

Redux tidak digunakan. Tidak ada store, slice, atau async thunk di hasil pencarian repository. Oleh karena itu, testing Redux tidak menjadi bagian kebutuhan saat ini.

## 2. Modul aplikasi

| Modul | Lokasi utama | Sumber risiko |
|---|---|---|
| Authentication | `src/services/auth`, `(auth)/login` | Session invalid, redirect, validasi login |
| Properties | `src/services/properties`, `src/features/properties` | UUID, field wajib, data owner |
| Rooms | `src/services/rooms`, `src/features/rooms` | Harga, status kamar, ketersediaan |
| Tenants | `src/services/tenants`, `src/features/tenants` | Identitas, nomor telepon, relasi kontrak |
| Contracts | `src/services/contract`, `src/features/contracts` | Periode, due day, status, keterhubungan tenant/room |
| Invoices | `src/services/invoices`, `src/features/invoices` | Billing period, total, jatuh tempo, status |
| Payments | `src/services/payments`, `src/features/payments` | Nilai pembayaran, bukti, invoice, partial payment |
| Finance | `src/services/finance`, `src/features/finance` | Konsistensi income/expense, piutang, aging |
| Expenses | `src/services/expenses`, `src/features/expenses` | Validasi nominal, kategori, tanggal |
| Maintenance | `src/services/maintenance`, `src/features/maintenance` | Completion, cost, payment, expense melalui RPC |
| Booking | `src/services/booking`, `src/features/booking` | Expiry, payment, refund, cancel, convert |
| Reports | `src/services/reports`, `src/features/reports` | Periode, agregasi bulanan, kategori metode |
| Settings | `src/services/settings`, `src/features/settings` | Timezone, payment account, password |
| Dashboard | `src/services/dashboard`, `src/features/dashboard` | Occupancy, receivable, revenue, trend, timezone |
| Shared UI | `src/components` | Loading, empty, error, form, table, modal |

## 3. Kandidat unit test

### Format dan utility

- `src/lib/utils/currencyFormatter.ts`
- `src/lib/utils/compactCurrencyFormatter.ts`
- `src/lib/utils/formatDate.ts`
- `src/features/dashboard/dashboard.utils.ts`
- `src/lib/supabase/fetch-all-rows.ts`
- `src/lib/supabase/timezone.ts`

Kasus penting meliputi nilai `null`/`undefined`/NaN, formatting Indonesia, compact currency, invalid date, timezone, pagination, dan perhitungan hari overdue.

### Validasi Zod

Prioritas skema:

- `src/services/payments/schema.ts`
- `src/services/invoices/schema.ts`
- `src/services/contract/schema.ts`
- `src/services/maintenance/schema.ts`
- `src/services/booking/schema.ts`
- `src/services/tenants/schema.ts`
- `src/services/rooms/schema.ts`
- `src/services/expenses/schema.ts`
- `src/services/settings/schema.ts`
- `src/services/reports/schema.ts`
- `src/services/properties/schema.ts`

### Business logic dan agregasi

- `src/services/finance/aggregation.ts`: pemetaan income invoice/booking, exclusion booking payment yang sudah dikreditkan ke invoice, pemetaan refund, dan sorting.
- Dashboard occupancy dan kategori kamar: occupied, reserved, maintenance, dan available harus saling eksklusif.
- Dashboard aging bucket dan financial trend.
- Finance summary dan monthly net profit.
- Report period, monthly aggregation, income method, dan expense category.
- Maintenance completion: cost 0 tidak memerlukan expense data; cost > 0 memerlukan expense date dan payment method.

## 4. Kandidat integration test

### Prioritas kritikal

1. Payment action + `create_invoice_payment` RPC, proof path, authentication, dan cleanup bukti saat RPC gagal.
2. Maintenance action + `complete_maintenance` RPC.
3. Booking action + RPC create, update, payment, cancel, dan convert.
4. Contract action + create/update/status, termasuk relasi room dan tenant.
5. Invoice generation action dan invoice service.
6. Finance page aggregation dan dashboard analytics.
7. Settings payment account + RPC default account.

### Service read/query

- `src/services/payments/service.ts`
- `src/services/invoices/service.ts`
- `src/services/contract/service.ts`
- `src/services/rooms/service.ts`
- `src/services/tenants/service.ts`
- `src/services/maintenance/service.ts`
- `src/services/booking/service.ts`
- `src/services/expenses/service.ts`
- `src/services/properties/service.ts`
- `src/services/dashboard/service.ts`
- `src/services/finance/service.ts`
- `src/services/reports/service.ts`
- `src/services/settings/service.ts`

Untuk setiap service, test wajib memverifikasi parameter query/auth, hasil yang dipetakan, empty response, database error, dan propagation error.

## 5. Kandidat component test

Prioritas:

- Shared feedback: `EmptyState`, `Skeleton`, `Modal`, `ConfirmDialog`, `FormError`.
- Shared form controls: `Input`, `NumberInput`, `Select`, `DatePicker`, `TextArea`.
- Shared table: `DataTable`, `TablePagination`, `TableToolbar`.
- Payment: form, proof upload, detail modal, loading/empty state.
- Maintenance: complete maintenance modal.
- Invoice: generate invoice modal dan filters.
- Booking: cancel/payment/convert modal dan form.
- Contract: form/filters/detail modal.
- Dashboard KPI and trend: loading/empty/error presentation.

Ant Design harus dikueri melalui role, label, dan accessible name. Jangan membangun assertion berdasarkan struktur internal DOM Ant Design.

## 6. Dependency dan mocking

### Supabase

Mock `@supabase/ssr` atau wrapper `createClient`, serta implementasi chain query yang benar-benar dipakai:

- `auth.getUser`
- `from`
- `select`
- `insert`
- `update`
- `delete`
- `eq`
- `neq`
- `in`
- `gte`
- `lte`
- `order`
- `range`
- `limit`
- `single`
- `maybeSingle`
- `rpc`
- `storage.from().remove/upload`

Mock harus reusable tetapi configurable per test. Test tidak boleh terhubung ke Supabase production atau staging dengan write operation.

### Next.js

Mock bila digunakan test:

- `next/headers`: `cookies`
- `next/cache`: `revalidatePath`
- `next/navigation`: `useRouter`, `usePathname`, `useSearchParams`
- `next/server`: redirect/notFound jika diuji
- `server-only`, apabila komponen atau module mengimpornya

### Browser

Mock hanya kebutuhan aktual: `matchMedia`, `ResizeObserver`, `IntersectionObserver`, local/session storage.

### Waktu

Gunakan tanggal deterministik dan fake timers hanya untuk skenario yang bergantung pada waktu. Perilaku timezone harus diuji terhadap `Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura` sesuai skema settings.

## 7. Dependency package saat audit

`package.json` saat ini belum memiliki Vitest atau Testing Library.

Dependency Playwright sudah tersedia dan harus tetap berfungsi:

- `@playwright/test`
- Playwright config: `playwright.config.ts`
- Test root: `tests`

Dependency Vitest yang perlu dievaluasi pada Step 2:

- `vitest`
- `@vitest/coverage-v8`
- `@testing-library/react`
- `@testing-library/user-event`
- `@testing-library/jest-dom`
- `jsdom`
- `@vitejs/plugin-react`
- `@testing-library/dom`

Plugin React dan Testing Library hanya dipasang jika implementasi component test membutuhkannya. Tidak perlu menambah Redux testing dependencies karena Redux tidak digunakan.

## 8. Konfigurasi environment

Environment variable yang ditemukan:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Vitest harus menggunakan dummy values. Jangan membuka, menyalin, atau memakai `.env.local` sebagai credential test. Jangan membuat test yang mengeksekusi Supabase production. Supabase publishable key bukan service role key, tetapi tetap tidak boleh dipakai untuk integration production.

## 9. Risiko testing

1. Query chain Supabase rentan mock tidak akurat dan dapat menghasilkan false positive.
2. Server action dan service async sulit diuji bila mock `cookies`, auth, dan `revalidatePath` tidak konsisten.
3. Operasi RPC memiliki aturan data integrity database yang tidak sepenuhnya terlihat dari service/action.
4. Date dan timezone dapat membuat test flaky jika menggunakan tanggal runtime.
5. Number/string conversion pada payment, invoice, expense, dan room dapat mengubah hasil jika tidak normalisasi.
6. Component Ant Design bisa berubah struktur DOM lintas versi.
7. Playwright dan Vitest memakai root `tests` yang sama; konfigurasi harus memisahkan test file dengan pola test yang jelas.
8. Test dengan Next.js server-only modules dapat gagal jika environment Vitest belum menyediakan alias dan mocks yang tepat.

## 10. Prioritas implementasi

Urutan yang direkomendasikan:

1. Konfigurasi Vitest, setup jsdom, alias `@/*`, coverage, dan script package.
2. Mock Supabase, Next.js, browser API, serta factory data.
3. Utility dan timezone/date functions.
4. Seluruh Zod schema.
5. Finance aggregation.
6. Fetch-all pagination.
7. Payment dan maintenance RPC/action.
8. Booking dan contract RPC/action.
9. Dashboard dan finance service.
10. Component shared dan critical form/modal.
11. Coverage report dan dokumentasi.

## 11. Status baseline

- Vitest: belum tersedia.
- Unit test: belum ada.
- Integration test: belum ada.
- Component test: belum ada.
- Playwright: tersedia dengan test login.
- Redux: tidak digunakan.
- Supabase: digunakan melalui browser dan server client.
- Test database: tidak boleh menggunakan production.
- Production build: belum divalidasi sebagai bagian audit ini.

## 12. Open question

Tidak ditemukan kebutuhan perubahan business logic pada tahap audit. Aturan domain yang tersedia di schema dan migration sudah menjadi sumber kebenaran. Jika ada perilaku database yang tidak tercermin jelas di code/service, jangan dibuat asumsi; perilaku tersebut perlu dicatat sebagai open question dan diverifikasi dengan migration atau project maintainer.
