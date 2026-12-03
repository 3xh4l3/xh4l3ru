# xh4l3.ru

Личный сайт на Astro. Для локального запуска нужен Node.js 22.12 или новее.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

`npm run build` создаёт статические страницы и индекс поиска в `dist/`. Для публикации Nginx раздаёт содержимое этой папки.

Пуш в `main` запускает [сборку и выкладку](.github/workflows/deploy.yml). После сборки сервер забирает архив из `site-build` по двухминутному таймеру. SHA опубликованной версии доступен по `/site-version.txt`.

## Как добавлять материалы

- **Технологии и протоколы.** Добавь файл `src/content/docs/tech/<slug>.mdx` для адреса `/tech/<slug>/`. Обязателен `title`. Дополнительные поля — `description`, `order` и `draft`. Файл автоматически появится в списке и боковом меню. Заголовки второго и третьего уровня попадут в оглавление.
- **Подразделы.** Создай `src/content/docs/tech/<подраздел>/index.md` или `index.mdx` с названием в `title`. Материалы из той же папки появятся на странице подраздела и под ним в боковом меню. Например, `tech/wifi/wifi7.mdx` даст страницу `/tech/wifi/wifi7/`.
- **Инструменты.** Такой же файл в `src/content/docs/tools/`. В MDX можно импортировать `.astro`-компонент со скриптом, выполняемым в браузере. Самостоятельные HTML-страницы и их ресурсы можно положить в `public/demos/` и открыть по `/demos/…`.
- **Полезные ссылки.** Добавь запись в [links.yaml](src/content/links.yaml). Нужны уникальный `id`, `title` и `url`. Поля `description` и `tags` необязательны. В файле есть пример.
- **Фотографии.** Положи фото в `src/content/photos/<album>/`. Для адресов используй латиницу, цифры и дефисы. Имена файлов вида `01.jpg`, `02.jpg` задают порядок. Необязательный `index.md` управляет названием, обложкой и подписями. Текст под метаданными отображается над фотографиями.

Пример метаданных альбома `src/content/photos/trip/index.md`:

```yaml
---
title: Поездка
cover: 02.jpg
captions:
  01.jpg: Утро в дороге
  02.jpg: Вид с тропы
---
```

Для технических страниц использованы компоненты и стили [Stratus](https://github.com/CloudCannon/stratus-astro-documentation-template). Каталог адаптирован из [Minted Directory](https://github.com/masterkram/minted-directory-astro), просмотр фото — из [Simple Photo Gallery](https://github.com/arthursoares/simple-photo-gallery). Лицензии лежат рядом с кодом в `src/themes/`.
