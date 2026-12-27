# Security Specification - ARL CLIMA

## 1. Data Invariants
- A `ServiceOrder` must belong to a valid `Client`.
- An `Equipment` must belong to a valid `Client`.
- A `MaintenancePlan` must link to a valid `Equipment` and `Client`.
- Only `admin` role can modify `systemUsers` or global `settings`.
- Users can only read/write their own profiles in `systemUsers` (if they are technicians) or if they are `admin`/`manager`.
- Financial data should only be accessible by `admin` or `manager`.

## 2. The "Dirty Dozen" Payloads (Denial Expected)

1. **Identity Spoofing**: Attempt to create a client document setting `ownerId` to another user's ID.
2. **Privilege Escalation**: A non-admin user attempting to update their own `role` to 'admin' in `systemUsers`.
3. **Orphaned Resource**: Creating a `ServiceOrder` with a `clientId` that does not exist in the `clients` collection.
4. **Invalid State Transition**: Updating a `ServiceOrder` status from 'Finalizada' to 'Aberta' (illegal terminal state change).
5. **PII Leak**: Unauthenticated user trying to read the `clients` collection.
6. **Shadow Update**: Adding a field `isVerified: true` to a `Technician` document during a standard update.
7. **Resource Poisoning**: Using a 2MB string for a client's `name`.
8. **Malicious ID**: Creating a document with ID `../../secrets`.
9. **Financial Access**: A user with `technician` role trying to read `financialTransactions`.
10. **Immutability Breach**: Attempting to change the `createdAt` timestamp of a `ServiceOrder`.
11. **Null ID**: Creating an equipment without an `id` field.
12. **Foreign Foreign Key**: Setting an `equipmentId` on a `ServiceOrder` that belongs to a different `clientId`.

## 3. Test Runner Logic
The following checks will be implemented in `DRAFT_firestore.rules` and verified via ESLint.
