# 100 идей продуктов для IT

Статический каталог из 100 идей программ для инженерной работы: проблема, ключевые функции, стек, срок MVP, сложность и модель монетизации. Поиск, фильтры по 10 направлениям, избранное в браузере, адаптив.

## Сайт

Открыть: `https://<логин>.github.io/product-ideas-ru/`

Главная страница — `index.html`: один самодостаточный файл без внешних запросов, шрифтов и CDN. Работает и локально двойным кликом.

## Структура

- `index.html` — собранный сайт (его отдаёт GitHub Pages)
- `source/index.html`, `source/style.css`, `source/data.js`, `source/app.js` — исходники для правок
- `source/README.md` — команды сборки

## Обновить сайт

Правки вносите в `source/`, затем пересоберите экспорт:

```text
multitool-node --skill websites site.cjs bundle source/index.html index.html
```

и закоммитьте оба изменения.

## Публикация

Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)` → Save.
