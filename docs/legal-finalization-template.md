# Legal Finalization Template

Цель: быстро закрыть `E4-T05` после получения согласованного юридического текста.

## Где менять текст

- `src/lib/legal-copy.ts`
  - `LEGAL_COPY.statusNote`
  - `LEGAL_COPY.privacy.paragraphs`
  - `LEGAL_COPY.consent.paragraphs`

## Порядок

1. Вставить согласованный текст в `LEGAL_COPY.privacy.paragraphs`.
2. Вставить согласованный текст в `LEGAL_COPY.consent.paragraphs`.
3. Обновить `LEGAL_COPY.statusNote`:
   - до согласования: предупреждающий текст;
   - после согласования: нейтральная финальная формулировка или пустая строка.
4. Проверить страницы:
   - `/privacy-policy`
   - `/personal-data-consent`
   - `checkout` (корректность ссылок и читаемость).
5. Прогнать:
   - `npm run smoke:a11y`
   - `npm test`
   - `npm run build`

## Критерий закрытия E4-T05

- На legal-страницах отображается финально согласованный текст.
- Временные/черновые формулировки удалены.
