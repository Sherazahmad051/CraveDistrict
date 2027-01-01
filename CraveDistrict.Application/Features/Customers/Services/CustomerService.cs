using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Customers.DTOs;
using CraveDistrict.Application.Features.Customers.Interfaces;
using CraveDistrict.Domain.Entities.Customers;

namespace CraveDistrict.Application.Features.Customers.Services;

public class CustomerService(ICustomerRepository customers, IUnitOfWork unitOfWork) : ICustomerService
{
    public async Task<IReadOnlyList<CustomerDto>> CustomersAsync(string? search, CancellationToken ct = default) =>
        (await customers.ListAsync(search, ct)).Select(Map).ToList();

    public async Task<CustomerDto?> CustomerAsync(int id, CancellationToken ct = default) =>
        await customers.GetByIdAsync(id, ct) is { } customer ? Map(customer) : null;

    public async Task AddAsync(CustomerInput input, CancellationToken ct = default)
    {
        var (name, phone) = Clean(input);
        if (await customers.GetByPhoneAsync(phone, ct) is not null)
            throw new ArgumentException("A customer with this phone already exists.");
        customers.Add(new Customer { Name = name, Phone = phone, UserId = CleanUserId(input.UserId) });
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task UpdateAsync(int id, CustomerInput input, CancellationToken ct = default)
    {
        var customer = await customers.GetByIdAsync(id, ct) ?? throw new ArgumentException("Customer not found.");
        var (name, phone) = Clean(input);
        if (await customers.GetByPhoneAsync(phone, ct) is { } existing && existing.Id != id)
            throw new ArgumentException("A customer with this phone already exists.");
        (customer.Name, customer.Phone, customer.UserId) = (name, phone, CleanUserId(input.UserId));
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task RemoveAsync(int id, CancellationToken ct = default)
    {
        var customer = await customers.GetByIdAsync(id, ct) ?? throw new ArgumentException("Customer not found.");
        customers.Remove(customer);
        await unitOfWork.SaveChangesAsync(ct);
    }

    private static (string Name, string Phone) Clean(CustomerInput input)
    {
        var name = input.Name.Trim();
        if (name.Length == 0) throw new ArgumentException("Enter the customer name.");
        var phone = input.Phone.Trim();
        if (!System.Text.RegularExpressions.Regex.IsMatch(phone, @"^03\d{9}$"))
            throw new ArgumentException("Enter a phone number like 03001234567.");
        return (name, phone);
    }

    private static string? CleanUserId(string? userId) =>
        string.IsNullOrWhiteSpace(userId) ? null : userId.Trim();

    private static CustomerDto Map(Customer customer) =>
        new(customer.Id, customer.Name, customer.Phone, customer.UserId);
}
