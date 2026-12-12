# L1 data and knowledge

The first local connector accepts bounded UTF-8 CSV bytes and an opaque attachment locator. `importCsv` retains positional headers and cells, including duplicate labels, quoted delimiters and embedded line breaks. The content hash covers the exact bytes. The snapshot ID binds that hash to its locator. `resolveCell` checks the snapshot and both coordinates. `barSeries` returns each mark's original label, source cell and numeric value. Blank or nonnumeric cells produce a row-specific error. [CSV parser](https://csv.js.org/parse/api/sync/)

The native store can commit a verified import and its scene events atomically. Historical resolution requires a matching snapshot within the chat's committed event prefix. It recovers the original filename, import time and bytes. Import controls, the registered table and chart, and presentation checks are the next integration work. See LLD-C §5 and SRS FR-02, FR-03, FR-33 and FR-55.
