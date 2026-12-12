# Electronic Parts supplier handling

[SPE-1074](https://linear.app/spectranoir/issue/SPE-1074) continues from `b6c9141a`. Electronic Parts use the existing supplier backlog under SPE-2319. One medium load is included in the supplier's ordinary handling. The authored one-unit load weighs 0.6 mass units and adds zero labor. A three-unit load weighs 1.8 and adds 1.2 person-weeks. One supplier handler works the extra labor, rounded up to whole campaign weeks, so the order takes two extra weeks.

The queue already persists lead time and settles it at week close. The browser check compares both order sizes across reload and confirms delivery only once. New three-bundle orders claim a posted Logistics worker through the shared staff-time ledger. One usable shift counts at each week close. Losing the post pauses handling, and delivery requires both completed handling and the original lead time. Existing paid orders keep their saved terms. Finished Ritual Components retain unknown weight.
