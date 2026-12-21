# Crown of the Century

1790–1900 arası geçen, mevsim bazlı sıra tabanlı Avrupa strateji oyunu (React + Vite + TypeScript + Tailwind).

## Çalıştırma

    npm install
    npm run dev      # http://localhost:3000
    npm run build
    npm run lint     # tip kontrolü

## Yapı

- `src/App.tsx` — ana oyun kabuğu
- `src/core/` — oyun mantığı (`simulation.ts`), tipler, veri dosyaları (`data/`)
- `src/components/europe/` — harita ve katman arayüzleri
