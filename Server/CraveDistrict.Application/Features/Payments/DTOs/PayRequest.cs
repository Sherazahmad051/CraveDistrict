using System.ComponentModel.DataAnnotations;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Payments.DTOs;

public record PayRequest(PaymentMethod Method, [Range(0, 1000000)] decimal Tendered);
