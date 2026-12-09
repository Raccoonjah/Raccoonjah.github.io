# Технические решения PolarMetal

Статус: **принято**. Правила применяются к новому и изменяемому коду лендинга на Astro.

| Область | Решение | Как применяем |
| --- | --- | --- |
| Стили | [Tailwind CSS](https://tailwindcss.com/) | Подключаем через `@tailwindcss/vite`. Используем утилиты Tailwind; общие цвета и шрифты из `DESIGN.md` задаём один раз в теме `@theme`. |
| Архитектура | [Feature-Sliced Design](https://feature-sliced.design/) | Следуем правилам слоёв, изоляции слайсов и публичного API. Не создаём пустые слои и слайсы про запас. |
| 3D-графика | [Three.js](https://github.com/mrdoob/three.js) | Пакет `three` оставляем для будущих задач. На текущем лендинге используем фотографии без кнопки «Посмотреть в 3D» и не загружаем 3D-сцену. |

## Границы FSD в Astro

- `src/pages/` в корне Astro-проекта — файловый роутер, а не каталог FSD-слайсов. Файл маршрута связывает URL с публичным API страницы и не содержит бизнес-логики. Алиас `@/` указывает на текущий `src/`. Слой страниц FSD физически называется `src/views/`, чтобы Astro не создавал маршруты из его компонентов. Например, `/` импортирует `Home` из `@/views/home`.
- Порядок слоёв сверху вниз: `app → pages → widgets → features → entities → shared`. Внутри FSD импорт между слоями разрешён только вниз, в том числе через несколько уровней. Слайсы одного слоя изолированы друг от друга.
- Слайсы называем по предметной области (`pages/home`), сегменты внутри — по назначению (`ui`, `model`, `api`, `lib`, `config`). В `app` и `shared` используем сегменты без слайсов.
- Извне обращаемся к слайсу через его публичный API: например, из `@/widgets/catalog`, а не из `@/widgets/catalog/ui/Catalog.astro`. Внутри слайса используем относительные импорты.
- Сцена конкретного превью принадлежит слайсу, который её показывает. В `shared/lib` выносим только переиспользуемый 3D-код без знаний о каталоге PolarMetal.

## Sitemap

- Интеграция `@astrojs/sitemap` подключена в `astro.config.mjs`.
- Адрес сайта задан напрямую в `astro.config.mjs`: `site: 'https://raccoonjah.github.io'`. Файлы `.env` для сборки не нужны.
- Команда `npm run build` создаёт `dist/sitemap-index.xml` и файлы карты сайта. В `public/robots.txt` указана постоянная ссылка `https://raccoonjah.github.io/sitemap-index.xml`.
- Тестовый лендинг по-прежнему содержит `noindex,nofollow` в `src/views/home/ui/Home.astro`. Подключение sitemap не снимает запрет индексации; его нужно пересмотреть отдельно перед публикацией.

## GitHub Pages

- В репозитории откройте **Settings → Pages → Build and deployment → Source** и выберите **GitHub Actions**.
- Воркфлоу `.github/workflows/deploy.yml` запускается при push в `main` или вручную через **Actions → Deploy to GitHub Pages → Run workflow**. Если основная ветка называется иначе, измените `on.push.branches`.
- Сборка использует Node.js 24, `npm ci` и `npm run build`; содержимое `dist/` публикуется отдельным заданием с правами `pages: write` и `id-token: write`. Личный токен не требуется.
- `actions/configure-pages` передаёт путь репозитория в параметр Astro `--base`; адрес сайта берётся из `astro.config.mjs`. Текущая ссылка в `robots.txt` рассчитана на публикацию в корне `https://raccoonjah.github.io/`. При переносе в подпапку нужно изменить ссылку в `robots.txt`, а при смене домена — также `site` в конфигурации Astro.
- Пути к изображениям из `public/` учитывают `import.meta.env.BASE_URL`, чтобы работать и локально, и в подпапке GitHub Pages.
