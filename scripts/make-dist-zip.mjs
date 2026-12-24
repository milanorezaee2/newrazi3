/**
 * ساخت فایل dist.zip در ریشهٔ پروژه از پوشهٔ dist ساخته‌شده با Vite.
 * برای اجرا: npm run build:zip  (یا npm run build برای فقط پوشهٔ dist).
 * همهٔ فایل‌ها (از جمله فایل‌های پنهان .htaccess و .user.ini) مستقیماً در ریشهٔ zip قرار می‌گیرند
 * تا با یک بار Extract داخل public_html همگی سر جای خودشان قرار بگیرند.
 *
 * برای آرشیو پوشه‌ای که سازندهٔ دیگر بتواند `dist/` را جدا ویرایش کند:
 *   node scripts/make-dist-zip.mjs --folder
 * این حالت `downloads/dist-folder.zip` را با پیشوند `dist/` می‌سازد.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const folderMode = process.argv.includes("--folder");
const outZip = folderMode ? path.join(root, "downloads", "dist-folder.zip") : path.join(root, "dist.zip");

if (!fs.existsSync(path.join(distDir, "index.html"))) {
  console.error("dist/index.html not found. Run `npm run build` first.");
  process.exit(1);
}

const alreadyCompressed = new Set([".mp4", ".webm", ".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".woff2", ".woff", ".ico"]);

/* Minimal ZIP writer (stored/deflate entries, ZIP64 not needed below 4GB). */
function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { dosTime, dosDate };
}

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const chunks = [];
const central = [];
let offset = 0;

function addEntry(name, data, mtime) {
  const nameBuf = Buffer.from(name, "utf8");
  const { dosTime, dosDate } = dosDateTime(mtime || new Date());
  const crc = crc32(data);
  const compress = name.endsWith("/") || !alreadyCompressed.has(path.extname(name).toLowerCase());
  const method = compress ? 8 : 0;
  const body = compress ? deflateRawSync(data, { level: 6 }) : data;

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 flag
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);

  chunks.push(local, nameBuf, body);
  const localOffset = offset;
  offset += local.length + nameBuf.length + body.length;

  const cent = Buffer.alloc(46);
  cent.writeUInt32LE(0x02014b50, 0);
  cent.writeUInt16LE(20, 4);
  cent.writeUInt16LE(20, 6);
  cent.writeUInt16LE(0x0800, 8);
  cent.writeUInt16LE(method, 10);
  cent.writeUInt16LE(dosTime, 12);
  cent.writeUInt16LE(dosDate, 14);
  cent.writeUInt32LE(crc, 16);
  cent.writeUInt32LE(body.length, 20);
  cent.writeUInt32LE(data.length, 24);
  cent.writeUInt16LE(nameBuf.length, 28);
  cent.writeUInt16LE(0, 30);
  cent.writeUInt16LE(0, 32);
  cent.writeUInt16LE(0, 34);
  cent.writeUInt16LE(0, 36);
  cent.writeUInt32LE(name.endsWith("/") ? 0x10 : 0, 38);
  cent.writeUInt32LE(localOffset, 42);
  central.push(Buffer.concat([cent, nameBuf]));
}

function walk(dir, prefix = "") {
  const rel = path.relative(distDir, dir).replace(/\\/g, "/");
  const directoryName = `${prefix}${rel}`;
  if (rel) addEntry(directoryName + "/", Buffer.alloc(0), fs.statSync(dir).mtime);
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    const entryRel = `${directoryName}${rel ? "/" : ""}${ent.name}`;
    if (ent.isDirectory()) {
      walk(full, prefix);
    } else {
      addEntry(entryRel, fs.readFileSync(full), fs.statSync(full).mtime);
    }
  }
}

walk(distDir, folderMode ? "dist/" : "");
const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(0, 4);
end.writeUInt16LE(0, 6);
end.writeUInt16LE(central.length, 8);
end.writeUInt16LE(central.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);
end.writeUInt16LE(0, 20);

fs.mkdirSync(path.dirname(outZip), { recursive: true });
fs.writeFileSync(outZip, Buffer.concat([...chunks, centralBuf, end]));
console.log(`Created ${outZip} (${central.length} entries, ${(fs.statSync(outZip).size / (1024 * 1024)).toFixed(1)} MB)`);
