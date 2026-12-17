import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// The web and admin theme.ts files hold the same list and defaults.
export const FONTS = ['DM Sans', 'Inter', 'Nunito', 'Poppins', 'Roboto', 'Fraunces', 'Lora', 'Merriweather', 'Playfair Display', 'Plus Jakarta Sans', 'System'] as const;
export const MAX_LOGO_BYTES = 200 * 1024;

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Checks the type named in the data URL against the file's first bytes. */
function isLogo(url: string) {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!match) return false;
  const data = Buffer.from(match[2], 'base64');
  if (data.length > MAX_LOGO_BYTES) return false;
  if (match[1] === 'png') return data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (match[1] === 'jpeg') return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  return data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP';
}

const text = (max: number) => z.string().trim().min(1).max(max);
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be a colour like #1a2b3c').toLowerCase();

const colours = z.object({ brand: colour, brandContrast: colour, bg: colour, surface: colour, text: colour })
  .strict()
  .superRefine((c, ctx) => {
    // WCAG AA: 4.5:1 for text, 3:1 for buttons and focus rings against what is behind them.
    const pairs = [
      ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['brandContrast', 'brand', 4.5],
      ['brand', 'bg', 3], ['brand', 'surface', 3],
    ] as const;
    for (const [fg, bg, min] of pairs) {
      // Format errors are already reported; do not compute a ratio from bad input.
      if (!/^#[0-9a-f]{6}$/.test(c[fg] + '') || !/^#[0-9a-f]{6}$/.test(c[bg] + '')) continue;
      const ratio = contrast(c[fg], c[bg]);
      if (ratio < min) {
        ctx.addIssue({ code: 'custom', path: [fg], message: `${fg} on ${bg} has contrast ${ratio.toFixed(2)}:1; at least ${min}:1 is needed` });
      }
    }
  });

export const brandSchema = z.object({
  appName: text(40),
  tagline: text(100),
  city: text(80),
  logoDataUrl: z.string().max(280_000, 'logo must be 200 KB or smaller')
    .refine(isLogo, 'logo must be a PNG, JPEG or WebP image of 200 KB or smaller').nullable(),
  colors: colours,
  fontBody: z.enum(FONTS),
  fontDisplay: z.enum(FONTS),
  fontScale: z.number().min(0.875).max(1.25),
  radius: z.number().int().min(0).max(24),
  motion: z.enum(['full', 'reduced', 'off']),
}).strict();

export type BrandConfig = z.infer<typeof brandSchema>;

export const defaults: BrandConfig = {
  appName: 'OORILO',
  tagline: 'Your Town. Everything Delivered.',
  city: 'Bapatla, Andhra Pradesh',
  logoDataUrl: null,
  colors: { brand: '#104e8b', brandContrast: '#ffffff', bg: '#f3f7fc', surface: '#ffffff', text: '#17243a' },
  fontBody: 'Plus Jakarta Sans',
  fontDisplay: 'Plus Jakarta Sans',
  fontScale: 1,
  radius: 14,
  motion: 'full',
};

/** brand.json sits beside the SQLite file, so it lives in the same persistent volume. */
function configPath() {
  // Prisma resolves a relative SQLite path from the folder holding schema.prisma.
  const prismaDir = fileURLToPath(new URL('../../../prisma/', import.meta.url));
  const url = process.env.DATABASE_URL ?? '';
  const database = url.startsWith('file:') ? url.slice(5).split('?')[0] : '';
  return path.join(path.dirname(path.resolve(prismaDir, database || 'dev.db')), 'brand.json');
}

export async function readBrand(onError: (error: unknown) => void): Promise<BrandConfig> {
  try {
    return brandSchema.parse(JSON.parse(await readFile(configPath(), 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') onError(error);
    return defaults;
  }
}

let saving: Promise<unknown> = Promise.resolve();

/** Writes through a temporary file, one save at a time, so a reader never sees half a file. */
export function writeBrand(config: BrandConfig) {
  const next = saving.catch(() => {}).then(async () => {
    const file = configPath();
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(config, null, 2));
    await rename(`${file}.tmp`, file);
  });
  saving = next;
  return next;
}
