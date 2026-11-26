---
status: accepted
---

# One order state with stock reserved at checkout

MedSwift has one Order record with one status. Customer tracking, the pharmacy
card and the rider job all read that record; only server-side transitions move
it. Placing an order decrements the pharmacy's stock count immediately, and a
rejected or cancelled order restores it.

Considered alternatives: keep the prototype's three independent state slices
(each actor sees a different truth); let the pharmacy accept decide stock
(two customers can buy the last pack before either is checked). We chose one
write model because all four roles are real in v1 and the audit showed the
split slices produce contradictory screens. Stock is reserved at checkout
because that is the moment the customer commits.
