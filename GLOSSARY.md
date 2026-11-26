# MedSwift

MedSwift is a medicine marketplace connecting customers with licensed neighbourhood pharmacies, riders and network administrators in Karachi.

## Language

**Customer**:
A person who browses live pharmacy stock and places an order without signing in during the pilot.
_Avoid_: User, buyer, account, client

**Staff**:
A pharmacy, rider or administrator who signs in by email link and holds one role in the network.
_Avoid_: Admin (when meaning any staff member), operator, backend user

**Order**:
The single record with one status that the customer, pharmacy and rider all read; only the server changes that status.
_Avoid_: Basket, cart, job, queue item

**Stock count**:
The number of packs a pharmacy has available for a medicine, shared by the storefront and the pharmacy portal.
_Avoid_: Inventory row, quantity (when used alone), offer count

**Prescription approval**:
The pharmacist's decision that releases a prescription-only order for dispensing after a real file has been reviewed.
_Avoid_: Rx flag, upload check, verification

**Demo checkout**:
The pilot's order step that records a payment method without moving money.
_Avoid_: Payment, transaction, purchase
