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
  const prefix = `${section}/`;
  return entries
    .filter(({ id }) => {
      const path = id.replace(/\/index$/, '');
      return path.startsWith(prefix) && !path.slice(prefix.length).includes('/');
    })
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, 'ru'));
}

function navPage(entry: CollectionEntry<'docs'>): NavPage {
  return {
    href: docHref(entry.id),
    title: entry.data.title,
    order: entry.data.order,
    children: [],
  };
}

export function getDocsNav(entries: CollectionEntry<'docs'>[]): DocsNav {
  return {
    lead: [{ href: '/', title: 'На главную', order: 0, children: [] }],
    groups: sections.map(({ id, name }) => {
      const overview: NavPage = {
        href: `/${id}/`,
        title: 'Обзор',
        order: 0,
        children: [],
      };
      const pages = [overview];

      for (const entry of sectionEntries(entries, id)) {
        const page = navPage(entry);
        if (entry.id.endsWith('/index')) {
          const subsection = entry.id.replace(/\/index$/, '');
          page.children = sectionEntries(entries, subsection).map(navPage);
          pages.push(page);
        } else {
          overview.children.push(page);
        }
      }

      return { name, collapsed: true, pages };
    }),
  };
}
