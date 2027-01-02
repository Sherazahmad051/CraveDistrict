# Database Design (single outlet)
SQL Server Express `localhost\SQLEXPRESS`, database `CraveDistrictDb`. Schema is managed by EF Core
migrations; the applied migrations are `20261231092459_InitialCreate`,
`20270101095707_AddOrderDiscount` (adds `Orders.DiscountCode` and `Orders.DiscountAmount`) and
`20270102051352_AddRefreshTokens` (adds `RefreshToken`). Money defaults to `decimal(18,2)`, stock
quantities use `decimal(18,3)`, times are UTC `datetime2`, and enums are stored as `int`.

## Identity (ASP.NET Core Identity)
`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetRoleClaims`,
`AspNetUserLogins`, `AspNetUserTokens`. These hold staff logins only; passwords are hashed by Identity.
`ApplicationUser : IdentityUser` and `ApplicationRole : IdentityRole`. Seeded roles: Administrator,
Manager, Cashier, Kitchen.

| Table | Fields and relations |
|---|---|
| `RefreshToken` | Id, UserId FK -> `AspNetUsers` (cascade), TokenHash `nvarchar(64)` unique (SHA-256 lowercase hex of the raw 64-byte random token), FamilyId uniqueidentifier, CreatedAt, ExpiresAt, RevokedAt?, ReplacedByTokenHash `nvarchar(64)`?, SecurityStamp `nvarchar(max)` (stamp at issue time), DeviceInfo `nvarchar(200)`?, RowVersion (`timestamp`) |

`RefreshToken` rules: raw tokens are never stored (only the SHA-256 hash); a login starts a new
`FamilyId`; every successful refresh revokes the presented row (sets `RevokedAt` and
`ReplacedByTokenHash`) and inserts a new row in the same family; presenting a revoked token returns
`401` and revokes every row in that family; logout, change-password, admin reset-password, role
change and disable/enable revoke all active rows for the user. `SecurityStamp` records the user's
Identity stamp at issue; the API rejects a refresh cookie whose stamp no longer matches the user.
Expired/revoked rows are kept for reuse detection/auditing (no automatic purge yet).

## Catalogue
| Table | Fields and relations |
|---|---|
| `Categories` | Id, Name `nvarchar(80)`, Slug `nvarchar(80)` unique, SortOrder int |
| `Products` | Id, CategoryId FK -> `Categories` (Restrict), Name `nvarchar(120)`, Slug `nvarchar(120)` unique, Sku `nvarchar(40)` unique, Description `nvarchar(1000)`, IsActive bit, IsFeatured bit |
| `ProductVariant` | Id, ProductId FK cascade, Name `nvarchar(max)`, Price `decimal(18,2)` |
| `ProductAddon` | Id, ProductId FK cascade, Name `nvarchar(max)`, Price `decimal(18,2)` |
| `ProductImage` (planned) | Id, ProductId FK cascade, Path `nvarchar(300)`, SortOrder int |
| `ModifierGroup` (planned) | Id, Name `nvarchar(100)`, MinSelect int, MaxSelect int |
| `ModifierOption` (planned) | Id, ModifierGroupId FK cascade, Name `nvarchar(120)`, PriceDelta `decimal(18,2)` |

## Ordering and payments
| Table | Fields and relations |
|---|---|
| `Orders` | Id, Number `nvarchar(30)` unique, IdempotencyKey `nvarchar(64)` unique, TrackingToken `nvarchar(max)` (random secret, stored as issued), Type int, Status int, CustomerName, Phone, Address?, TableNumber?, Subtotal, DiscountCode `nvarchar(40)`?, DiscountAmount `decimal(18,2)` (default 0), Tax, DeliveryFee, Total, CreatedAt, RowVersion (`timestamp`) |
| `OrderItem` | Id, OrderId FK cascade, ProductId int (no FK), Name, Variant, Addons (comma-separated text), UnitPrice, Quantity int, LineTotal |
| `OrderStatusHistory` | Id, OrderId FK cascade, From int, To int, UserId, At. Replaces the old `OrderStatusChange` entity; table name in the schema stays `OrderStatusHistory` |
| `OrderItemModifier` (planned) | Id, OrderItemId FK cascade, NameSnapshot `nvarchar(200)`, PriceSnapshot `decimal(18,2)`, Quantity int |
| `Payment` | Id, OrderId FK cascade + unique (one payment per order), Method int, Amount, Tendered, Change, UserId, At |

## Inventory and other tables
| Table | Fields and relations |
|---|---|
| `InventoryItem` | Id, Name `nvarchar(80)` unique, Unit `nvarchar(max)`, Quantity `decimal(18,3)`, ReorderLevel `decimal(18,3)`, RowVersion (`timestamp`) |
| `StockTransaction` | Id, InventoryItemId FK cascade, Type int, Change `decimal(18,3)`, Balance `decimal(18,3)`, Reason, UserId, At (owned collection of `InventoryItem`) |
| `Customer` | Id, Name `nvarchar(120)`, Phone `nvarchar(20)` indexed (unique checked by the service), UserId `nvarchar(450)`? |
| `KitchenTicket` (planned) | Id, OrderId unique, Number `nvarchar(30)`, AcceptedAt?, ReadyAt? |
| `Discount` | Id, Code `nvarchar(40)` unique (stored uppercase), Type int, Value `decimal(18,2)`, ValidFrom?, ValidTo?, MinOrder `decimal(18,2)`, UsageLimit int?, TimesUsed int |
| `RestaurantSetting` | Id, Name `nvarchar(120)`, Address `nvarchar(300)`, Phone `nvarchar(40)`, TaxRate `decimal(18,2)` (fraction), DeliveryFee `decimal(18,2)`, ReceiptWidthMm int. Single row; no row yet means configuration defaults apply. |

`Customer`, `Discount` and `RestaurantSetting` are now used by the Customers, Discounts and Settings
controllers/services. `KitchenTicket`, `ProductImage`, `ModifierGroup`, `ModifierOption` and
`OrderItemModifier` are mapped and present in the schema but have no feature endpoints yet. The
`Billing` controller reads bills from orders; it does not add a table.

## Indexes
- `Categories.Slug` unique.
- `Products.Slug` and `Products.Sku` unique; `Products.CategoryId` indexed.
- `ProductVariant.ProductId`, `ProductAddon.ProductId`, `ProductImage.ProductId`, `ModifierOption.ModifierGroupId`.
- `Orders.Number` and `Orders.IdempotencyKey` unique; `Orders(Status, CreatedAt)`.
- `OrderItem.OrderId`, `OrderStatusHistory.OrderId`, `OrderItemModifier.OrderItemId`.
- `Payment.OrderId` unique; `StockTransaction.InventoryItemId`; `InventoryItem.Name` unique.
- `Customer.Phone`, `KitchenTicket.OrderId` unique, `Discount.Code` unique.
- `RefreshToken.TokenHash` unique; `RefreshToken.FamilyId` and `RefreshToken.UserId` indexed.
- Standard Identity indexes.

## Rules and seeded state
- Delete behaviour: order -> items/history/payment and product -> variants/addons/images cascade;
  products -> category is Restrict (deactivate products instead of deleting categories in use).
- `InventoryItem.Apply` records every change as a `StockTransaction`; stock cannot go below zero.
  `Adjustment` sets the counted quantity rather than adding to it.
- Current order writes save the order, items, history and payment through EF Core change tracking;
  the unique `IdempotencyKey` index makes concurrent retries return the original order.
- Sessions: access JWTs are not stored; their `stamp` claim is validated against
  `AspNetUsers.SecurityStamp` on every request, so credential/role/disable changes take effect
  immediately. The refresh token table (26 tables now, including `RefreshToken`; 25 before Phase 2)
  is described above.
- Discounts are snapshotted on the order (`Orders.DiscountCode`, `Orders.DiscountAmount`), so
  editing or deleting a `Discount` row never changes existing orders or bills. The discount is
  taken off the subtotal before tax; the delivery fee is not discounted
  (`Total = Subtotal - DiscountAmount + Tax + DeliveryFee`). After the order row is saved the API
  increments `Discount.TimesUsed` (only while below `UsageLimit`); an idempotent retry of the same
  key returns the stored order and does not increment again. There is no database-level guard
  against two distinct concurrent orders both redeeming the last use of a limited code yet.
- A single transaction covering kitchen tickets (and the discount redemption counter) arrives with
  those features.
- Development seed on an empty database: 11 categories (`burgers`, `pizza`, `wraps`, `sandwiches`,
  `chicken`, `sides`, `snacks`, `drinks`, `shakes`, `desserts`, `deals`), one product `Zinger Burger`
  (`BRG-001`) with Regular 450 / Large 550 and add-ons Extra Cheese 80, Extra Patty 150, Extra Sauce 30.
  The administrator account comes from `Seed:Email` / `Seed:Password`.
- Recipe deduction is not designed beyond a future `RecipeItem` table.
