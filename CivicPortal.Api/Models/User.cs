using System.ComponentModel.DataAnnotations;

namespace CivicPortal.Api.Models;

public class User
{
    public int Id { get; set; }
    [Required, MaxLength(100)] public string FullName { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string Email { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [Required, MaxLength(255)] public string PasswordHash { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Role { get; set; } = "Citizen"; // Citizen, FieldOfficer, Admin
    [MaxLength(80)] public string? Department { get; set; }
    public int? WardId { get; set; }
    public Ward? Ward { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
