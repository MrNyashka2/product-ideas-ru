# 100 идей продуктов для IT

Статический одностраничный каталог: карточки идей, поиск, фильтры по 10 направлениям, избранное в localStorage.

## Файлы

- `index.html` — разметка страницы (точка входа)
- `style.css` — оформление и адаптив
- `data.js` — массив `IDEAS` (100 идей) и `CATEGORIES`
- `app.js` — рендер, фильтры, карточка идеи, избранное
- `../100-idej-dlya-it.html` — собранный одностраничный экспорт для раздачи

## Сборка и проверка

```text
multitool-node --skill websites site.cjs bundle ideas/index.html 100-idej-dlya-it.html
multitool-node --skill websites site.cjs check 100-idej-dlya-it.html
```

Правки вносятся в исходники, затем экспорт пересобирается той же командой.
