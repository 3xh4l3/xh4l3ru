import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<ImageMetadata>(
  '../content/photos/*/*.{avif,jpg,jpeg,png,webp,AVIF,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' },
);

export async function getAlbums() {
  const metadata = new Map((await getCollection('albums')).map((entry) => [entry.id, entry]));
  const byAlbum = new Map<string, { filename: string; image: ImageMetadata }[]>();

  for (const [path, image] of Object.entries(files)) {
    const [slug, filename] = path.split('/').slice(-2);
    const photos = byAlbum.get(slug) ?? [];
    photos.push({ filename, image });
    byAlbum.set(slug, photos);
  }

  return [...byAlbum]
    .filter(([slug]) => !metadata.get(slug)?.data.draft)
    .map(([slug, files]) => {
      const entry = metadata.get(slug);
      const title = entry?.data.title ?? slug.replace(/[-_]+/g, ' ');
      const photos = files.sort((a, b) => a.filename.localeCompare(b.filename, 'ru', { numeric: true }))
        .map((photo, index) => ({
          ...photo,
          caption: entry?.data.captions[photo.filename],
          alt: entry?.data.captions[photo.filename] ?? `Фотография ${index + 1} из альбома «${title}»`,
        }));
      const cover = photos.find(({ filename }) => filename === entry?.data.cover) ?? photos[0];
      return { slug, title, photos, cover, entry };
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'ru', { numeric: true }));
}

export function albumHref(slug: string) {
  return `/photos/${encodeURIComponent(slug)}/`;
}
