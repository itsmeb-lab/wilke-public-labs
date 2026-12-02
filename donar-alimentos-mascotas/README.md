# Donación de alimentos para mascotas

Spanish reader edition of the [existing English catalog](../pet-food-donation-rules/catalog.json). This is a localized view of the same 25 records, not new policy evidence or an additional original-record inventory. It retains all seven unconfirmed answers, including all five City of Charlotte answers. Humane Society of Charlotte is a separate organization; donation acceptance does not establish eligibility or availability for receiving food assistance.

The dictionary is pinned to the English catalog's Git blob and uses the already-published Spanish localization function and shared comparison renderer. No source-review date changes merely because the translation is published. The City of Charlotte source retains its November 26 review date and December 1 unavailable-retrieval notice; other source dates remain as recorded.

Run `node scripts/update-pet-food-es.mjs --write` to regenerate HTML/CSV, then `--check` to verify them. A changed English catalog requires editorial review before the dictionary's source identity can be updated. Also review static introductory notices, reciprocal language links, finder routes and download paths; those notices are outside the generated block.

CSV column names and machine-readable status codes are retained and explained in Spanish on the page. Source maintenance resolves to both language views without duplicating the combined dataset. No live availability or new current-policy verification is claimed by this localization.
