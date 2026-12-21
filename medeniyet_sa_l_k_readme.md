# Medeniyet Sağlık — Hastane Kayıt ve Randevu Sistemi (Veri Yapıları Projesi)

Bu proje, C dili ile geliştirilip WebAssembly (`hastane.wasm` / `hastane.js`) üzerinden tarayıcı arayüzüne (`index.html`, `app.js`) bağlanan bir hastane kayıt, randevu, triyaj, tahlil/reçete ve kampüs içi rota uygulamasıdır.

## Çalıştırma (Yerel Sunucu Gerekli)

WebAssembly (`hastane.wasm`) tarayıcı güvenlik politikaları gereği `file://` üzerinden doğrudan açıldığında yüklenmez. Projeyi yerel bir HTTP sunucusu ile çalıştırın:

```bash
python3 -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000/index.html` adresini açın.

## Yeniden Derleme (Emscripten)

`hospital_wasm.c` dosyasında değişiklik yapılırsa `hastane.js` ve `hastane.wasm` dosyalarını yeniden derleyin:

```bash
emcc hospital_wasm.c -O2 -s WASM=1 -s EXPORTED_RUNTIME_METHODS='["ccall","cwrap","UTF8ToString"]' -s ALLOW_MEMORY_GROWTH=1 -o hastane.js
```

> Not: `index.html` içinde `locateFile` sürüm sorgusunu (`?v=...`) güncelleyerek önbellek çakışmalarını önleyebilirsiniz.

## Zaman ve Uzay Karmaşıklığı Analiz Tablosu

Aşağıdaki tablo `hospital_wasm.c` içindeki temel veri yapıları ve algoritmaların teorik analizini gösterir (`n`: kayıt/hasta sayısı, `L`: önek/kelime uzunluğu, `k`: dönen sonuç sayısı, `M`: Trie düğüm sayısı, `Σ`: alfabe boyutu, `N`: sabit kapasite, `V`: düğüm sayısı):

| Veri Yapısı / Algoritma | Operasyon | Zaman Karmaşıklığı | Uzay Karmaşıklığı |
| :--- | :--- | :--- | :--- |
| **AVL Ağacı** (Hasta) | `insertAVL`, `searchAVL`, `deleteAVL` (ID ile) | $O(\log n)$ | $O(n)$ |
| **Trie** (Hasta & Katalog) | `trieInsert`, önek arama | $O(L + k)$ | $O(\Sigma \cdot M)$ |
| **QuickSort** (Doktor) | `quickSortDoctors` | Ort: $O(n \log n)$, En kötü: $O(n^2)$ | $O(\log n)$ |
| **MergeSort** (Randevu) | `mergeSortAppointments` | $O(n \log n)$ | $O(n)$ |
| **Binary Search** (Saat) | `binarySearchSlot` | $O(\log n)$ | $O(1)$ |
| **Stack** (Geri Al / Yinele) | `push`, `pop` | $O(1)$ | $O(N)$ |
| **Circular Queue** (Bekleme) | `enqueue`, `dequeue` | $O(1)$ | $O(N)$ |
| **Min-Heap** (Triyaj) | `heapPush`, `heapPop` | $O(\log n)$ | $O(N)$ |
| **Graf — Dijkstra** | `wasm_shortest_path_dijkstra` | $O(V^2)$ | $O(V^2)$ |
| **Graf — BFS** | `wasm_shortest_path_bfs` | $O(V^2)$ | $O(V^2)$ |

## Veri Aktarımı ve Notlar

- **CSV / JSON I/O:** Yönetim panelinde randevu CSV dışa/içe aktarımı ve klinik JSON yedekleme/yükleme özellikleri bulunur.
- **Not:** `tcEntries` eşlemesi mevcut sürümde doğrusal arama yapısıyla tutulmaktadır; rapor/sunumda ileride Hash Table ile iyileştirilebilecek bir nokta olarak belirtilebilir.