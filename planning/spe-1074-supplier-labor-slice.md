# Electronic Parts supplier handling

[SPE-1074](https://linear.app/spectranoir/issue/SPE-1074) continues from `b6c9141a`. Electronic Parts use the existing supplier backlog under SPE-2319. One medium load is included in the supplier's ordinary handling. The authored one-unit load weighs 0.6 mass units and adds zero labor. A three-unit load weighs 1.8 and adds 1.2 person-weeks. One supplier handler works the extra labor, rounded up to whole campaign weeks, so the order takes two extra weeks.

The queue already persists lead time and settles it at week close. The browser check compares both order sizes across reload and confirms delivery only once. This slice models supplier labor through delivery time. Finished Ritual Components retain unknown weight.
