import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';

const font = (pkg: string, file: string) =>
  readFileSync(join(process.cwd(), 'node_modules/@fontsource', pkg, 'files', file));

// satori reads static .woff files only (not woff2 or variable fonts).
const inter = (subset: string, w: 400 | 600 | 700) => font('inter', `inter-${subset}-${w}-normal.woff`);
const fonts = [
  { name: 'Inter', data: inter('latin', 700), weight: 700 as const },
  { name: 'Inter', data: inter('latin', 600), weight: 600 as const },
  { name: 'Inter', data: inter('latin', 400), weight: 400 as const },
  // satori doesn't fall back between fonts that share a name, so Greek gets its own.
  { name: 'InterGreek', data: inter('greek', 700), weight: 700 as const },
  { name: 'InterGreek', data: inter('greek', 600), weight: 600 as const },
  { name: 'InterGreek', data: inter('greek', 400), weight: 400 as const },
];

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children, ...extra },
});

/** Cut at a word boundary so the card never ends mid-word. */
const clip = (t: string, max: number) =>
  t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '') + '…';

export interface OgCard {
  title: string;
  eyebrow?: string; // e.g. "No. 1 · 20 Oct 2026"
  description?: string;
  cover?: string; // absolute path of the cover image file
}

/** 1200×630 PNG: white card, site name and date on top, title, description, cover photo on the right. */
export async function renderOg({ title, eyebrow, description, cover }: OgCard): Promise<Buffer> {
  const photo = cover
    ? 'data:image/jpeg;base64,' + (await sharp(cover).resize(400, 470, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer()).toString('base64')
    : null;
  const narrow = Boolean(photo);
  const size = narrow ? (title.length > 60 ? 42 : title.length > 40 ? 48 : 56) : title.length > 60 ? 54 : title.length > 40 ? 62 : 72;
  const F = 'Inter, InterGreek';
  const tree = h('div', { width: 1200, height: 630, background: '#ffffff', fontFamily: F, color: '#1b1f24', borderTop: '10px solid #1f4f8f' }, [
    h('div', { flex: 1, flexDirection: 'column', padding: narrow ? '56px 48px 56px 72px' : '56px 72px' }, [
      h('div', { fontSize: 26, fontWeight: 600, color: '#1b1f24' }, 'Sky Workbench'),
      h('div', { flex: 1, flexDirection: 'column', justifyContent: 'center' }, [
        eyebrow ? h('div', { fontSize: 24, fontWeight: 600, color: '#5c6670', marginBottom: 16, textTransform: 'uppercase', letterSpacing: 1.5 }, eyebrow) : null,
        h('div', { fontWeight: 700, fontSize: size, lineHeight: 1.12, letterSpacing: -1 }, title),
        description
          ? h('div', { fontWeight: 400, fontSize: narrow ? 25 : 29, lineHeight: 1.4, color: '#5c6670', marginTop: 22 }, clip(description, narrow ? 100 : 130))
          : null,
      ].filter(Boolean)),
      h('div', { fontSize: 22, color: '#5c6670' }, 'skyworkbench.com'),
    ]),
    photo ? h('div', { padding: '70px 72px 70px 0', alignItems: 'center' }, h('img', { borderRadius: 12 }, undefined, { src: photo, width: 400, height: 470 })) : null,
  ].filter(Boolean));
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
