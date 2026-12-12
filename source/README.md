# Исходники каталога

- `index.html` — разметка страницы (точка входа)
- `style.css` — оформление, адаптив, вкладки карточки
- `data.js` — массив `IDEAS` (100 идей) и `CATEGORIES`
- `extras-a.js` — конкретика и промпты для идей 1–50
- `extras-b.js` — конкретика и промпты для идей 51–100
- `app.js` — рендер, фильтры, карточка, вкладка промпта, избранное
- `../index.html` — собранный одностраничный экспорт

## Сборка и проверка

```bash
multitool-node --skill websites site.cjs bundle source/index.html index.html
multitool-node --skill websites site.cjs check index.html
```

Правки вносятся в исходники, затем экспорт пересобирается той же командой.


