# cPanel / shared-hosting deployment

The deployable site is the generated **`dist/` directory**, not the repository root. It contains the Vite SPA, static media, and the native PHP/MySQL API.

## Build the downloadable packages

```bash
npm ci
npm run build
node scripts/make-dist-zip.mjs          # dist.zip: flattened for public_html
node scripts/make-dist-zip.mjs --folder # downloads/dist-folder.zip: top-level dist/
```

`dist/` is also tracked in the Git branch so another builder can edit it alongside `src/`, `api/`, and `public/`. The ZIP files are generated artifacts and are intentionally not committed.

## Upload to cPanel

### Option A — recommended for the hosting account

1. Back up the existing `public_html` and database.
2. Upload **`dist.zip`**.
3. Extract it **directly into `public_html`**. Do not create `public_html/dist/`.
4. Confirm that these entries are at the hosting root, including hidden files:
   - `index.html`, `.htaccess`, `.user.ini`
   - `assets/`, `images/`, `fonts/`, `videos/`
   - `api/index.php`, `api/config.php`, `api/lib/`, `api/seed/`, `api/storage/`

### Option B — for another builder

Use **`downloads/dist-folder.zip`** or the GitHub branch archive. It contains a top-level `dist/` folder. Copy the **contents** of that folder into `public_html`; keep a separate editable copy of `dist/` in the project for future builds.

## Required hosting configuration

- PHP **8+** with `pdo_mysql` enabled.
- MySQL or MariaDB, and Apache/LiteSpeed with `mod_rewrite` enabled.
- The web-server user must be able to write to `api/storage/` (the application creates its object subdirectories on demand).
- Set `SQLITE_PATH` to an empty string for MySQL. SQLite is only for local development.

Edit **`api/config.php`** on the hosting account:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` with the values from cPanel → MySQL Databases.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` with a unique, strong administrator password.
- SMTP/Resend, Google, and TURN values only if those optional features are used.

The values shipped in the repository are placeholders/development defaults. Replace them before launch; do not commit real database passwords or administrator credentials to GitHub.

## Post-deployment checks

Test these addresses on the actual hosting domain:

```text
/                         public portfolio
/academy                  public academy
/api/health               JSON health response
/admin/fa                 administrator login/panel
```

Also verify that direct requests to `api/config.php`, `api/seed/content.json`, and `api/storage/` are denied, and that uploaded private media is not publicly downloadable. If `/api/health` returns a database error, check the MySQL credentials, PHP PDO driver, database privileges, and `api/storage` permissions before changing application code.

The local preview uses PHP-WASM and temporary SQLite; it does not verify the remote cPanel database or Apache configuration. Remote checks must be performed on the hosting account.
