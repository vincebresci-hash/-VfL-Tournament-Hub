# Release 7.1.1 – PDF-ABNAHME

## Code changes (done)
- Main club logo ~+45% (82px / print 62px)
- Partner logos bottom ~+60% (118×38)
- Score/result boxes enlarged (26×18)
- Main sponsor header block enlarged
- Final-before-P3 order asserted in draft generator source check

## Format matrix (generate + visual review)

| Variant | Generate | Visual review |
|---|---|---|
| Bambini 2 groups | **NOT RUN** | Owner |
| Classic 2 groups | **NOT RUN** | Owner |
| CL 10/1 Top4 | **NOT RUN** | Owner |
| CL 10/1 Top8 | **NOT RUN** | Owner |
| CL 16/2 Top8 | **NOT RUN** | Owner |
| CL 18/3 ×5 Top16 | **NOT RUN** | Owner |
| CL 18/3 ×8 Top16 | **NOT RUN** | Owner |
| Draft | **NOT RUN** | Owner |
| With / without sponsors | **NOT RUN** | Owner |
| Long names | **NOT RUN** | Owner |
| A4 / A3 / QR if shared | **NOT RUN** | Owner (existing 7.0 CI PDF path still runs on push) |

## KO integrity (source)
- AF–Final / P3 placeholders exist in `draft-schedule-pdf.ts`
- Final emitted before third-place in generator (**PASS** unit assert)
- Odd chronological Final vs P3: **document only** if kickoff order odd — list-order helper already covered in 7.1 qualification tests

## Note
Keine Prod-/Preview-PDF-Mutation; Admin-PDF-Vorschau auf Preview für Owner-Augen.
