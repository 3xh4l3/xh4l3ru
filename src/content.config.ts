import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const docs = defineCollection({
  loader: glob({
    base: './src/content/docs',
    pattern: '{tech,tools}/**/*.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

const links = defineCollection({
  loader: file('src/content/links.yaml'),
  schema: z.object({
    title: z.string().min(1),
    url: z.url({ protocol: /^https?$/ }),
    description: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

const albums = defineCollection({
  loader: glob({
    base: './src/content/photos',
    pattern: '*/index.md',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z.object({
    title: z.string().optional(),
    cover: z.string().optional(),
    captions: z.record(z.string(), z.string()).default({}),
    draft: z.boolean().default(false),
  }),
});

export const collections = { docs, links, albums };
