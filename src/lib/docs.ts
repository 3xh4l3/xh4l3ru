import { getCollection, type CollectionEntry } from 'astro:content';

const sections = [
  { id: 'tech', name: 'Технологии и протоколы' },
  { id: 'tools', name: 'Инструменты' },
] as const;

type NavPage = {
  href: string;
  title: string;
  order: number;
  children: NavPage[];
};

export type DocsNav = {
  lead: NavPage[];
  groups: { name: string; collapsed: boolean; pages: NavPage[] }[];
};

export function docHref(id: string) {
  return `/${id.replace(/\/index$/, '')}/`;
}

export function getDocs() {
  return getCollection('docs', ({ data }) => !data.draft);
}

export function sectionEntries(entries: CollectionEntry<'docs'>[], section: string) {
  return entries
    .filter(({ id }) => id.startsWith(`${section}/`) && id !== `${section}/index`)
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, 'ru'));
}

export function getDocsNav(entries: CollectionEntry<'docs'>[]): DocsNav {
  return {
    lead: [{ href: '/', title: 'На главную', order: 0, children: [] }],
    groups: sections.map(({ id, name }) => ({
      name,
      collapsed: true,
      pages: [{
        href: `/${id}/`,
        title: 'Обзор',
        order: 0,
        children: sectionEntries(entries, id).map((entry) => ({
          href: docHref(entry.id),
          title: entry.data.title,
          order: entry.data.order,
          children: [],
        })),
      }],
    })),
  };
}
