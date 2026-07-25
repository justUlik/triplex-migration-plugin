# Triplex Migration Assistant

Pixso-плагин для полуавтоматической миграции legacy-компонентов на компоненты новой дизайн-системы.

## Что делает плагин

1. Дизайнер выделяет один legacy-компонент или фрейм в Pixso.
2. Плагин определяет имя выделенного слоя или его основного компонента.
3. По `output/migration-map.simple.json` находит варианты замены.
4. Дизайнер выбирает нужный new-компонент из списка.
5. Плагин ставит рядом фрейм с инстансом нового компонента.
6. Текстовые слои копируются из old в new по порядку: первый текст в первый, второй во второй и так далее.

## Куда вставлять component key

Ключи опубликованных Pixso-компонентов добавляются в `component-registry.json`.

Пример:

```json
{
  "Button": {
    "key": "PASTE_PUBLISHED_COMPONENT_KEY_HERE",
    "importType": "component"
  },
  "Text Field": {
    "key": "PASTE_PUBLISHED_COMPONENT_SET_KEY_HERE",
    "importType": "componentSet"
  }
}
```

`importType`:

- `component` — если key относится к конкретному опубликованному компоненту.
- `componentSet` — если key относится к набору variants; плагин возьмет первый variant-компонент из набора.

Если `key` пустой, плагин попробует найти компонент по имени среди локальных компонентов текущего Pixso-файла.

## Сборка

Из корня проекта:

```bash
node pixso-plugin/build.mjs
```

Сборка создает:

- `pixso-plugin/dist/main.js`
- `pixso-plugin/dist/ui.html`

Для загрузки в Pixso заархивируй папку `pixso-plugin` так, чтобы в архиве были:

- `manifest.json`
- `dist/main.js`
- `dist/ui.html`

## Ограничения MVP

- Mapping берется из `output/migration-map.simple.json`.
- Если имя выделенного компонента не совпадает с ключом mapping, old-компонент можно выбрать вручную в UI.
- Перенос текстовок работает эвристически по порядку текстовых слоев.
- Variants/states пока выбираются через конкретный new-компонент или первый variant из `componentSet`.
