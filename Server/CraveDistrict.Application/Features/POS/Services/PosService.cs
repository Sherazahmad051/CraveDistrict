using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Interfaces;
using CraveDistrict.Application.Features.Payments.DTOs;
using CraveDistrict.Application.Features.POS.DTOs;
using CraveDistrict.Application.Features.POS.Interfaces;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.POS.Services;

public class PosService(IOrderService orders, IOrderRepository repository, ICurrentUserService currentUser) : IPosService
{
    public async Task<PosOrderResult> CreateAsync(PosOrder request, string key, CancellationToken ct)
    {
        if (request.Type == OrderType.DineIn && string.IsNullOrWhiteSpace(request.TableNumber))
            throw new ArgumentException("Enter the table number.");
        if (request.Type == OrderType.Delivery)
            throw new ArgumentException("Delivery is not supported at the counter yet.");
        var order = await orders.PlaceAsync(
            new PlaceOrder("Walk-in", "", request.Type, null, request.TableNumber, request.Lines, request.DiscountCode), key, ct);
        return new PosOrderResult(order.Number, order.Total, order.Subtotal, order.DiscountAmount, order.DiscountCode);
    }

    public async Task<PaymentResult?> PayAsync(string number, PayRequest request, CancellationToken ct)
    {
        var order = await repository.FindByNumberAsync(number, ct);
        if (order is null) return null;
        if (order.Payment is { } paid) return new PaymentResult(paid.Change);
        order.Pay(request.Method, request.Tendered, currentUser.UserId);
        await repository.SaveAsync(ct);
        return new PaymentResult(order.Payment!.Change);
    }
}
