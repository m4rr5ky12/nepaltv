NEPAL Tv PHOTO TOOLS - VERSI PERBAIKAN CONVERTER RAW

PENTING: Upload ISI folder project ini ke repository GitHub m4rr5ky12/nepaltv,
langsung di halaman utama repository (root), bukan mengunggah folder induknya.

Langkah:
1. Ekstrak ZIP ini.
2. Buka https://github.com/m4rr5ky12/nepaltv
3. Upload semua isi folder nepal-photo-tools ke halaman utama repository.
   Pastikan file index.html, package.json, vite.config.js, folder assets,
   dan folder .github ikut terunggah.
4. Commit changes.
5. Buka Settings > Pages.
6. Pada Build and deployment > Source, pilih GitHub Actions.
7. Buka tab Actions dan tunggu workflow "Deploy NEPAL Tv PHOTO TOOLS"
   selesai dengan tanda centang hijau.
8. Buka https://m4rr5ky12.github.io/nepaltv/ lalu refresh Ctrl+Shift+R.

Jangan pilih Deploy from a branch untuk versi ini. Workflow GitHub Actions
akan memasang libraw-wasm dan membangun website agar modul RAW ikut terbit.

Catatan: format RAW yang didukung tetap bergantung pada kamera/codec LibRaw.
Pemrosesan dilakukan di browser pengunjung, bukan upload foto ke server.
