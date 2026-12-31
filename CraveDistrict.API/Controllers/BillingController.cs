using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

/// <summary>
/// Placeholder for the Billing feature folder (invoices, split payments, discounts on the bill).
/// No routes yet: receipt and KOT printing live in <see cref="PrintController"/>, payment in
/// <see cref="PaymentsController"/>. Add endpoints here when that phase starts.
/// </summary>
[ApiController]
public class BillingController : ControllerBase;
